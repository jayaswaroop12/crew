package com.example.crew.repository;

import com.example.crew.entity.Settlement;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Reads and writes the settlements table, and adds up the balances. */
public interface SettlementRepository extends JpaRepository<Settlement, Long> {

    /** The payments of one community, the newest first. */
    @EntityGraph(attributePaths = {"from", "to"})
    List<Settlement> findByCommunityIdOrderByCreatedAtDescIdDesc(Long communityId);

    /** Finds the payment only if it belongs to this community. */
    @EntityGraph(attributePaths = {"from", "to"})
    Optional<Settlement> findByIdAndCommunityId(Long id, Long communityId);

    /** The balance of a user or in a community. */
    interface Balance {
        Long getId();

        BigDecimal getTotal();
    }

    // nativeQuery: normal SQL instead of JPQL, because balance_entries is a view and not an entity
    /** The balance of everyone who ever shared an expense in this community, including people who left. */
    @Query(nativeQuery = true, value = """
            SELECT user_id AS id, SUM(amount) AS total FROM balance_entries
            WHERE community_id = :communityId GROUP BY user_id
            """)
    List<Balance> balancesOfCommunity(Long communityId);

    /** One user's balance in each community. The id is the community. */
    @Query(nativeQuery = true, value = """
            SELECT community_id AS id, SUM(amount) AS total FROM balance_entries
            WHERE user_id = :userId GROUP BY community_id
            """)
    List<Balance> balancesOfUser(Long userId);
}
