package com.example.crew.repository;

import com.example.crew.entity.Community;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and writes the communities table. */
public interface CommunityRepository extends JpaRepository<Community, Long> {

    Optional<Community> findByInviteCode(String inviteCode);
}
