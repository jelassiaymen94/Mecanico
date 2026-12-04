package com.mecanico.review.controller;

import com.mecanico.review.event.RequestCompletedEvent;
import com.mecanico.review.exception.ApiException;
import com.mecanico.review.security.CurrentUser;
import com.mecanico.review.service.EntitlementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Development / demo helper: simulates the MS2 RequestCompleted event until the
 * Request Service is available. ADMIN only.
 */
@RestController
@RequestMapping("/api/internal")
@Tag(name = "Internal", description = "Integration helpers (ADMIN only)")
public class InternalController {

    private final EntitlementService entitlementService;
    private final CurrentUser currentUser;

    public InternalController(EntitlementService entitlementService, CurrentUser currentUser) {
        this.entitlementService = entitlementService;
        this.currentUser = currentUser;
    }

    @PostMapping("/requests/completed")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(summary = "Register a completed request (simulates MS2 RequestCompleted)")
    public void registerCompletedRequest(@RequestBody RequestCompletedEvent event) {
        if (!currentUser.isAdmin()) {
            throw ApiException.forbidden("Only an administrator can simulate a completed request");
        }
        entitlementService.register(event);
    }
}
