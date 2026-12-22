package com.example.crew.service;

import com.example.crew.dto.ActivityPageResponse;
import com.example.crew.dto.ActivityResponse;
import com.example.crew.entity.ActivityLog;
import com.example.crew.entity.Community;
import com.example.crew.entity.User;
import com.example.crew.repository.ActivityLogRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Slice;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Saves and shows what happened in a community. */
@Service
public class ActivityService {

    private static final int PAGE_SIZE = 20;

    private final ActivityLogRepository activityLog;
    private final CommunityAccessService access;

    public ActivityService(ActivityLogRepository activityLog, CommunityAccessService access) {
        this.activityLog = activityLog;
        this.access = access;
    }

    /** The action continues the user's name, for example "joined the community". */
    public void record(Community community, User user, String action) {
        activityLog.save(new ActivityLog(community, user, action));
    }

    /** Shows one page of the feed, newest first. Page 0 is the first page. */
    @Transactional(readOnly = true)
    public ActivityPageResponse list(Long communityId, Long userId, int page) {
        access.requireMember(communityId, userId);
        Slice<ActivityLog> found = activityLog.findByCommunityIdOrderByCreatedAtDescIdDesc(communityId,
                PageRequest.of(page, PAGE_SIZE));
        return new ActivityPageResponse(found.map(ActivityResponse::from).getContent(), page, found.hasNext());
    }
}
