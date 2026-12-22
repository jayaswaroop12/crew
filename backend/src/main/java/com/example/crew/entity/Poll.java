package com.example.crew.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.CreationTimestamp;

/** A question that a community votes on until a deadline. */
@Entity
@Table(name = "polls")
public class Poll {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id", nullable = false, updatable = false)
    private Community community;

    @Column(nullable = false, length = 200)
    private String question;

    /** True: people may choose several options. False: only one. */
    @Column(nullable = false)
    private boolean multipleChoice;

    /** True: nobody can see who voted. */
    @Column(nullable = false)
    private boolean anonymous;

    @Column(nullable = false)
    private Instant deadline;

    // One poll has many options. They are saved and deleted together with the poll.
    @OneToMany(mappedBy = "poll", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<PollOption> options = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "created_by", nullable = false, updatable = false)
    private User createdBy;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected Poll() {
    }

    public Poll(Community community, User createdBy, String question, List<String> labels, boolean multipleChoice,
            boolean anonymous, Instant deadline) {
        this.community = community;
        this.createdBy = createdBy;
        update(question, labels, multipleChoice, anonymous);
        this.deadline = deadline;
    }

    /** Changes everything except the deadline. Allowed only while nobody has voted. */
    public void update(String question, List<String> labels, boolean multipleChoice, boolean anonymous) {
        this.question = question;
        this.multipleChoice = multipleChoice;
        this.anonymous = anonymous;
        for (int i = 0; i < labels.size(); i++) {
            if (i < options.size()) {
                options.get(i).setLabel(labels.get(i));
            } else {
                options.add(new PollOption(this, labels.get(i), i));
            }
        }
        while (options.size() > labels.size()) {
            options.removeLast();
        }
    }

    public boolean isOpen(Instant now) {
        return deadline.isAfter(now);
    }

    public Long getId() {
        return id;
    }

    public Community getCommunity() {
        return community;
    }

    public String getQuestion() {
        return question;
    }

    public boolean isMultipleChoice() {
        return multipleChoice;
    }

    public boolean isAnonymous() {
        return anonymous;
    }

    public Instant getDeadline() {
        return deadline;
    }

    public void setDeadline(Instant deadline) {
        this.deadline = deadline;
    }

    public List<PollOption> getOptions() {
        return options;
    }

    public User getCreatedBy() {
        return createdBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
