package com.example.crew.repository;

import com.example.crew.entity.Expense;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and writes the expenses table and its shares. */
public interface ExpenseRepository extends JpaRepository<Expense, Long> {

    /** The expenses of one community, the newest day first. */
    @EntityGraph(attributePaths = {"paidBy", "createdBy", "splits", "splits.user"})
    List<Expense> findByCommunityIdOrderByExpenseDateDescIdDesc(Long communityId);

    /** Finds the expense only if it belongs to this community. */
    @EntityGraph(attributePaths = {"paidBy", "createdBy", "splits", "splits.user"})
    Optional<Expense> findByIdAndCommunityId(Long id, Long communityId);
}
