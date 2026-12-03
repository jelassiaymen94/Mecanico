package com.mecanico.review.event;

import com.mecanico.review.service.EntitlementService;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "mecanico.events.enabled", havingValue = "true")
public class RequestCompletedListener {

    private final EntitlementService entitlementService;

    public RequestCompletedListener(EntitlementService entitlementService) {
        this.entitlementService = entitlementService;
    }

    @RabbitListener(queues = "${mecanico.events.request-completed-queue}")
    public void onRequestCompleted(RequestCompletedEvent event) {
        entitlementService.register(event);
    }
}
