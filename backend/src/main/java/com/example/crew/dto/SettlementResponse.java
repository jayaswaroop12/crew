package com.example.crew.dto;

import com.example.crew.entity.Settlement;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * A payment that was received.
 *
 * @param mayUndo true if the logged-in user may undo it
 */
public record SettlementResponse(Long id, Long fromUserId, String from, Long toUserId, String to, BigDecimal amount,
        Instant createdAt, boolean mayUndo) {

    public static SettlementResponse from(Settlement settlement, boolean mayUndo) {
        return new SettlementResponse(settlement.getId(), settlement.getFrom().getId(),
                settlement.getFrom().getName(), settlement.getTo().getId(), settlement.getTo().getName(),
                settlement.getAmount(), settlement.getCreatedAt(), mayUndo);
    }
}
