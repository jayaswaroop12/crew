package com.example.crew.service;

import com.example.crew.dto.PollRequest;
import com.example.crew.dto.PollResponse;
import com.example.crew.dto.PollResponse.OptionResult;
import com.example.crew.dto.PollResponse.Voter;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.NotificationType;
import com.example.crew.entity.Poll;
import com.example.crew.entity.PollOption;
import com.example.crew.entity.PollVote;
import com.example.crew.exception.ConflictException;
import com.example.crew.exception.InvalidFieldException;
import com.example.crew.exception.NotFoundException;
import com.example.crew.repository.PollRepository;
import com.example.crew.repository.PollVoteRepository;
import com.example.crew.repository.PollVoteRepository.Total;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates, shows, edits and deletes polls, and saves votes. */
@Service
public class PollService {

    private final PollRepository polls;
    private final PollVoteRepository votes;
    private final CommunityAccessService access;
    private final ActivityService activity;
    private final NotificationService notifications;

    public PollService(PollRepository polls, PollVoteRepository votes, CommunityAccessService access,
            ActivityService activity, NotificationService notifications) {
        this.polls = polls;
        this.votes = votes;
        this.access = access;
        this.activity = activity;
        this.notifications = notifications;
    }

    @Transactional
    public PollResponse create(Long communityId, Long userId, PollRequest request) {
        CommunityMember admin = access.requireAdmin(communityId, userId);
        requireFuture(request.deadline());
        Poll poll = polls.save(new Poll(admin.getCommunity(), admin.getUser(), request.question().strip(),
                cleanOptions(request), request.multipleChoice(), request.anonymous(), request.deadline()));
        record(admin, "created", poll);
        notifications.tellAll(admin, NotificationType.POLL, poll.getId(),
                "created the poll \"" + poll.getQuestion() + "\"");
        return describe(poll, userId);
    }

    /** Lists the polls of one community, the newest first. */
    @Transactional(readOnly = true)
    public List<PollResponse> list(Long communityId, Long userId) {
        access.requireMember(communityId, userId);
        return describeAll(polls.findByCommunityIdOrderByCreatedAtDescIdDesc(communityId), userId);
    }

    /** Lists the polls of all my communities, the newest first. */
    @Transactional(readOnly = true)
    public List<PollResponse> listMine(Long userId) {
        return describeAll(polls.findOfMyCommunities(userId), userId);
    }

    @Transactional(readOnly = true)
    public PollResponse get(Long communityId, Long pollId, Long userId) {
        access.requireMember(communityId, userId);
        return describe(polls.findByIdAndCommunityId(pollId, communityId).orElseThrow(PollService::notFound), userId);
    }

    /** Edits a poll. After the first vote only the deadline may change, so that votes keep their meaning. */
    @Transactional
    public PollResponse update(Long communityId, Long pollId, Long userId, PollRequest request) {
        CommunityMember admin = access.requireAdmin(communityId, userId);
        Poll poll = lockPoll(communityId, pollId);
        String question = request.question().strip();
        List<String> options = cleanOptions(request);
        boolean contentChanged = !question.equals(poll.getQuestion())
                || !options.equals(poll.getOptions().stream().map(PollOption::getLabel).toList())
                || request.multipleChoice() != poll.isMultipleChoice()
                || request.anonymous() != poll.isAnonymous();
        boolean deadlineChanged = !request.deadline().equals(poll.getDeadline());

        if (contentChanged && votes.existsByPollId(pollId)) {
            throw new ConflictException("People have already voted, so only the deadline can be changed");
        }
        boolean reopened = false;
        if (deadlineChanged) {
            requireFuture(request.deadline());
            reopened = !poll.isOpen(Instant.now());
            poll.setDeadline(request.deadline());
        }
        if (contentChanged) {
            poll.update(question, options, request.multipleChoice(), request.anonymous());
            polls.flush(); // gives new options their ids
        }
        if (contentChanged || deadlineChanged) {
            record(admin, reopened ? "reopened" : "edited", poll);
        }
        return describe(poll, userId);
    }

    /** Deletes the poll. PostgreSQL also deletes its votes. */
    @Transactional
    public void delete(Long communityId, Long pollId, Long userId) {
        CommunityMember admin = access.requireAdmin(communityId, userId);
        Poll poll = lockPoll(communityId, pollId);
        polls.delete(poll);
        record(admin, "deleted", poll);
    }

    /**
     * Saves my vote, or replaces the one I gave before.
     * Votes are not written to the activity feed, because that would show who took part in an anonymous poll.
     */
    @Transactional
    public PollResponse vote(Long communityId, Long pollId, Long userId, Set<Long> optionIds) {
        CommunityMember member = access.requireMember(communityId, userId);
        Poll poll = lockPoll(communityId, pollId);
        if (!poll.isOpen(Instant.now())) {
            throw new ConflictException("This poll is closed");
        }
        List<PollOption> chosen = poll.getOptions().stream()
                .filter(option -> optionIds.contains(option.getId())).toList();
        if (chosen.size() != optionIds.size()) {
            throw new InvalidFieldException("optionIds", "Choose options of this poll");
        }
        if (!poll.isMultipleChoice() && chosen.size() > 1) {
            throw new InvalidFieldException("optionIds", "Choose only one option");
        }

        List<PollVote> before = votes.findByPollIdInAndUserId(List.of(pollId), userId);
        Set<Long> alreadyChosen = before.stream().map(vote -> vote.getOption().getId()).collect(Collectors.toSet());
        votes.deleteAll(before.stream().filter(vote -> !optionIds.contains(vote.getOption().getId())).toList());
        votes.saveAll(chosen.stream().filter(option -> !alreadyChosen.contains(option.getId()))
                .map(option -> new PollVote(poll, option, member.getUser())).toList());
        return describe(poll, userId);
    }

    /** Finds a poll of this community and makes other votes and edits of it wait until we are done. */
    private Poll lockPoll(Long communityId, Long pollId) {
        return polls.findAndLock(pollId, communityId).orElseThrow(PollService::notFound);
    }

    /** One poll with its results. Only a named poll also gets the names of the voters. */
    private PollResponse describe(Poll poll, Long userId) {
        PollResponse result = describeAll(List.of(poll), userId).getFirst();
        if (poll.isAnonymous()) {
            return result;
        }
        Map<Long, List<Voter>> voters = votes.findByPollId(poll.getId()).stream()
                .sorted(Comparator.comparing((PollVote vote) -> vote.getUser().getName(),
                        String.CASE_INSENSITIVE_ORDER))
                .collect(Collectors.groupingBy(vote -> vote.getOption().getId(), Collectors.mapping(
                        vote -> new Voter(vote.getUser().getId(), vote.getUser().getName()), Collectors.toList())));
        List<OptionResult> options = result.options().stream()
                .map(option -> new OptionResult(option.id(), option.label(), option.votes(),
                        voters.getOrDefault(option.id(), List.of())))
                .toList();
        return new PollResponse(result.id(), result.communityId(), result.communityName(), result.question(),
                result.multipleChoice(), result.anonymous(), result.deadline(), result.createdBy(),
                result.createdAt(), result.voterCount(), options, result.myOptionIds());
    }

    /** Adds the results to many polls with only three queries. Never contains names of voters. */
    private List<PollResponse> describeAll(List<Poll> found, Long userId) {
        if (found.isEmpty()) {
            return List.of();
        }
        List<Long> ids = found.stream().map(Poll::getId).toList();
        Map<Long, Long> votesPerOption = toMap(votes.countVotesPerOption(ids));
        Map<Long, Long> votersPerPoll = toMap(votes.countVotersPerPoll(ids));
        Set<Long> mine = votes.findByPollIdInAndUserId(ids, userId).stream()
                .map(vote -> vote.getOption().getId()).collect(Collectors.toSet());
        return found.stream().map(poll -> new PollResponse(poll.getId(), poll.getCommunity().getId(),
                poll.getCommunity().getName(), poll.getQuestion(), poll.isMultipleChoice(), poll.isAnonymous(),
                poll.getDeadline(), poll.getCreatedBy().getName(), poll.getCreatedAt(),
                votersPerPoll.getOrDefault(poll.getId(), 0L),
                poll.getOptions().stream().map(option -> new OptionResult(option.getId(), option.getLabel(),
                        votesPerOption.getOrDefault(option.getId(), 0L), null)).toList(),
                poll.getOptions().stream().map(PollOption::getId).filter(mine::contains).toList())).toList();
    }

    private void record(CommunityMember admin, String verb, Poll poll) {
        activity.record(admin.getCommunity(), admin.getUser(), verb + " the poll \"" + poll.getQuestion() + "\"");
    }

    private static Map<Long, Long> toMap(List<Total> totals) {
        return totals.stream().collect(Collectors.toMap(Total::getId, Total::getTotal));
    }

    /** Removes extra spaces and refuses two options with the same text. */
    private static List<String> cleanOptions(PollRequest request) {
        List<String> options = request.options().stream().map(String::strip).toList();
        Set<String> different = new HashSet<>();
        options.forEach(option -> different.add(option.toLowerCase(Locale.ROOT)));
        if (different.size() < options.size()) {
            throw new InvalidFieldException("options", "Each option must be different");
        }
        return options;
    }

    private static void requireFuture(Instant deadline) {
        if (!deadline.isAfter(Instant.now())) {
            throw new InvalidFieldException("deadline", "Choose a date and time in the future");
        }
    }

    private static NotFoundException notFound() {
        return new NotFoundException("This poll does not exist");
    }
}
