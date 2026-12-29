package com.mecanico.review.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "mecanico.events.enabled", havingValue = "true")
public class RabbitConfig {

    @Bean
    public TopicExchange mecanicoEventsExchange(@Value("${mecanico.events.exchange}") String exchange) {
        return new TopicExchange(exchange, true, false);
    }

    @Bean
    public Queue requestCompletedQueue(
            @Value("${mecanico.events.request-completed-queue}") String queue,
            @Value("${mecanico.events.exchange}") String exchange,
            @Value("${mecanico.events.request-completed-routing-key}") String routingKey,
            @Value("${mecanico.events.request-completed-dlq}") String dlq) {
        return QueueBuilder.durable(queue)
                .withArgument("x-dead-letter-exchange", exchange)
                .withArgument("x-dead-letter-routing-key", dlq)
                .build();
    }

    @Bean
    public Queue requestCompletedDlq(@Value("${mecanico.events.request-completed-dlq}") String dlq) {
        return QueueBuilder.durable(dlq).build();
    }

    @Bean
    public Binding requestCompletedBinding(
            Queue requestCompletedQueue,
            TopicExchange mecanicoEventsExchange,
            @Value("${mecanico.events.request-completed-routing-key}") String routingKey) {
        return BindingBuilder.bind(requestCompletedQueue).to(mecanicoEventsExchange).with(routingKey);
    }

    @Bean
    public Binding requestCompletedDlqBinding(
            Queue requestCompletedDlq,
            TopicExchange mecanicoEventsExchange,
            @Value("${mecanico.events.request-completed-dlq}") String dlqRoutingKey) {
        return BindingBuilder.bind(requestCompletedDlq).to(mecanicoEventsExchange).with(dlqRoutingKey);
    }

    @Bean
    public Jackson2JsonMessageConverter rabbitMessageConverter(ObjectMapper objectMapper) {
        return new Jackson2JsonMessageConverter(objectMapper);
    }
}
