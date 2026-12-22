package com.example.crew.entity;

/** What a notification is about. The website uses it to open the right page. */
public enum NotificationType {
    EVENT, POLL, EXPENSE, PAYMENT, ROLE,
    /** The person was removed, so there is no page of the community to open. */
    REMOVED
}
