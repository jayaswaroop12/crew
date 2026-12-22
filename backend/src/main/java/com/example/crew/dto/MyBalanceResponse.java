package com.example.crew.dto;

import java.math.BigDecimal;

/** My balance in one community. Above zero I get money back, below zero I owe money. */
public record MyBalanceResponse(Long communityId, String communityName, BigDecimal balance) {
}
