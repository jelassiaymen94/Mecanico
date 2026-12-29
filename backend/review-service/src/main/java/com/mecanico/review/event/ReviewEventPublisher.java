package com.mecanico.review.event;

import com.mecanico.review.domain.Review;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class ReviewEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(ReviewEventPublisher.class);

    private final ObjectProvider<RabbitTemplate> rabbitTemplateProvider;
    private final boolean enabled;
    private final String exchange;

    public ReviewEventPublisher(
            ObjectProvider<RabbitTemplate> rabbitTemplateProvider,
            @Value("${mecanico.events.enabled:false}") boolean enabled,
            @Value("${mecanico.events.exchange}") String exchange) {
        this.rabbitTemplateProvider = rabbitTemplateProvider;
        this.enabled = enabled;
        this.exchange = exchange;
    }

    public void publishCreated(Review review) {
        publish("review.created", review);
    }

    public void publishUpdated(Review review) {
        publish("review.updated", review);
    }

    private void publish(String routingKey, Review review) {
        if (!enabled) {
            log.debug("Events disabled - skipping {} for review {}", routingKey, review.getId());
            return;
        }
        RabbitTemplate template = rabbitTemplateProvider.getIfAvailable();
        if (template == null) {
            log.warn("RabbitTemplate unavailable - {} for review {} not published", routingKey, review.getId());
            return;
        }
        try {
            template.convertAndSend(exchange, routingKey, ReviewEvent.of(routingKey, review));
            log.info("Published {} for review {}", routingKey, review.getId());
        } catch (RuntimeException exception) {
            // The review is already persisted: an unavailable broker must not fail the HTTP call.
            log.warn("Failed to publish {} for review {}: {}", routingKey, review.getId(), exception.getMessage());
        }
    }
}
