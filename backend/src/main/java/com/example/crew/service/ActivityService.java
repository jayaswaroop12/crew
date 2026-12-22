package com.example.crew.service;

import com.example.crew.entity.ActivityLog;
import com.example.crew.entity.Community;
import com.example.crew.entity.User;
import com.example.crew.repository.ActivityLogRepository;
import org.springframework.stereotype.Service;

/** Saves what happened in a community, for the activity feed. */
@Service
public class ActivityService {

    private final ActivityLogRepository activityLog;

    public ActivityService(ActivityLogRepository activityLog) {
        this.activityLog = activityLog;
    }

    /** The action continues the user's name, for example "joined the community". */
    public void record(Community community, User user, String action) {
        activityLog.save(new ActivityLog(community, user, action));
    }
}
