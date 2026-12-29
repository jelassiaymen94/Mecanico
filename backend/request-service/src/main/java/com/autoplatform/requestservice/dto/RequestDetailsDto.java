package com.autoplatform.requestservice.dto;

import java.util.List;

public record RequestDetailsDto(
        RequestSummaryDto request,
        List<RequestStatusHistoryDto> history) {
}
