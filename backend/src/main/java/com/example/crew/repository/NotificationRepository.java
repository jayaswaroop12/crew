package com.example.crew.repository;

import com.example.crew.entity.Notification;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the notifications table. Every query is limited to one user. */
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    /**
     * The newest notifications that are older than the given id. Page numbers would skip rows here,
     * because reading a message removes it from the "unread" list.
     */
    @EntityGraph(attributePaths = "community")
    @Query("""
            SELECT n FROM Notification n
            WHERE n.user.id = :userId AND n.id < :before AND (:unreadOnly = FALSE OR n.read = FALSE)
            ORDER BY n.id DESC
            """)
    Slice<Notification> findNewest(Long userId, long before, boolean unreadOnly, Pageable pageable);

    long countByUserIdAndReadFalse(Long userId);

    /** Returns 0 if the notification does not exist or belongs to someone else. */
    @Modifying
    @Query("UPDATE Notification n SET n.read = TRUE WHERE n.id = :id AND n.user.id = :userId")
    int markRead(Long id, Long userId);

    @Modifying
    @Query("UPDATE Notification n SET n.read = TRUE WHERE n.user.id = :userId AND n.read = FALSE")
    void markAllRead(Long userId);

    @Modifying
    @Query("DELETE FROM Notification n WHERE n.community.id = :communityId AND n.user.id = :userId")
    void deleteOfCommunity(Long communityId, Long userId);
}
