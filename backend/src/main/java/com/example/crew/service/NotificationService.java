package com.example.crew.service;

import com.example.crew.dto.NotificationPageResponse;
import com.example.crew.dto.NotificationResponse;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.Notification;
import com.example.crew.entity.NotificationType;
import com.example.crew.entity.User;
import com.example.crew.exception.NotFoundException;
import com.example.crew.repository.CommunityMemberRepository;
import com.example.crew.repository.NotificationRepository;
import java.util.Collection;
import java.util.List;
import java.util.function.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Slice;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates notifications for members and shows each person only their own. */
@Service
public class NotificationService {

    private static final int PAGE_SIZE = 20;

    private final NotificationRepository notifications;
    private final CommunityMemberRepository members;

    public NotificationService(NotificationRepository notifications, CommunityMemberRepository members) {
        this.notifications = notifications;
        this.members = members;
    }

    /** Tells every member except the person who did it. The action continues that person's name. */
    public void tellAll(CommunityMember actor, NotificationType type, Long targetId, String action) {
        save(actor, person -> true, type, targetId, action);
    }

    /** Tells only the given people. Whoever has left the community is skipped, because outsiders see nothing. */
    public void tell(Collection<Long> userIds, CommunityMember actor, NotificationType type, Long targetId,
            String action) {
        save(actor, person -> userIds.contains(person.getId()), type, targetId, action);
    }

    /** Tells someone that they were removed. This is the only message that a former member gets. */
    public void tellRemoved(User person, CommunityMember actor) {
        notifications.save(new Notification(person, actor.getCommunity(), NotificationType.REMOVED, null,
                actor.getUser().getName() + " removed you from the community"));
    }

    /** Deletes what a leaving member was told, so an outsider cannot read it later. */
    public void forget(Long communityId, Long userId) {
        notifications.deleteOfCommunity(communityId, userId);
    }

    /** Lists my notifications, newest first. "before" is the last id of the previous page. */
    @Transactional(readOnly = true)
    public NotificationPageResponse list(Long userId, boolean unreadOnly, Long before) {
        Slice<Notification> found = notifications.findNewest(userId, before == null ? Long.MAX_VALUE : before,
                unreadOnly, PageRequest.of(0, PAGE_SIZE));
        return new NotificationPageResponse(found.map(NotificationResponse::from).getContent(), found.hasNext());
    }

    @Transactional(readOnly = true)
    public long countUnread(Long userId) {
        return notifications.countByUserIdAndReadFalse(userId);
    }

    /** Someone else's notification counts as not found. */
    @Transactional
    public void markRead(Long id, Long userId) {
        if (notifications.markRead(id, userId) == 0) {
            throw new NotFoundException("This notification does not exist");
        }
    }

    @Transactional
    public void markAllRead(Long userId) {
        notifications.markAllRead(userId);
    }

    private void save(CommunityMember actor, Predicate<User> chosen, NotificationType type, Long targetId,
            String action) {
        String message = actor.getUser().getName() + " " + action;
        List<Notification> messages = members.findByCommunityId(actor.getCommunity().getId()).stream()
                .map(CommunityMember::getUser)
                .filter(person -> !person.getId().equals(actor.getUser().getId()))
                .filter(chosen)
                .map(person -> new Notification(person, actor.getCommunity(), type, targetId, message))
                .toList();
        notifications.saveAll(messages);
    }
}
