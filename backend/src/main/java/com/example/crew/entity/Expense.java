package com.example.crew.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.hibernate.annotations.CreationTimestamp;

/** Money that one person paid and several people share. */
@Entity
@Table(name = "expenses")
public class Expense {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id", nullable = false, updatable = false)
    private Community community;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "paid_by", nullable = false)
    private User paidBy;

    /** The day only, without a time. */
    @Column(nullable = false)
    private LocalDate expenseDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private SplitType splitType;

    @OneToMany(mappedBy = "expense", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExpenseSplit> splits = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "created_by", nullable = false, updatable = false)
    private User createdBy;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected Expense() {
    }

    public Expense(Community community, User createdBy) {
        this.community = community;
        this.createdBy = createdBy;
    }

    /** Sets everything that a person can type in. */
    public void update(String title, BigDecimal amount, User paidBy, LocalDate expenseDate) {
        this.title = title;
        this.amount = amount;
        this.paidBy = paidBy;
        this.expenseDate = expenseDate;
    }

    /**
     * Replaces the shares. All maps use the id of the user as the key.
     *
     * @param shares      what each person has to carry
     * @param percentages the typed percentages; empty for other split types
     * @param people      the users who belong to the ids
     */
    public void share(SplitType splitType, Map<Long, BigDecimal> shares, Map<Long, BigDecimal> percentages,
            Map<Long, User> people) {
        this.splitType = splitType;
        splits.removeIf(split -> !shares.containsKey(split.getUser().getId()));
        shares.forEach((userId, share) -> {
            ExpenseSplit split = splits.stream().filter(old -> old.getUser().getId().equals(userId)).findFirst()
                    .orElseGet(() -> addSplit(people.get(userId)));
            split.update(share, percentages.get(userId));
        });
    }

    private ExpenseSplit addSplit(User user) {
        ExpenseSplit split = new ExpenseSplit(this, user);
        splits.add(split);
        return split;
    }

    public Long getId() {
        return id;
    }

    public Community getCommunity() {
        return community;
    }

    public String getTitle() {
        return title;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public User getPaidBy() {
        return paidBy;
    }

    public LocalDate getExpenseDate() {
        return expenseDate;
    }

    public SplitType getSplitType() {
        return splitType;
    }

    public List<ExpenseSplit> getSplits() {
        return splits;
    }

    public User getCreatedBy() {
        return createdBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
