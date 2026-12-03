package com.mecanico.billing.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class StartupLinksLogger {

    private static final Logger log = LoggerFactory.getLogger(StartupLinksLogger.class);

    @Value("${server.port:8086}")
    private int serverPort;

    @EventListener(ApplicationReadyEvent.class)
    public void logStartupLinks() {
        log.info("==========================================================");
        log.info("MECANICO Billing Service (MS6) is ready on port {}", serverPort);
        log.info("Swagger UI : http://localhost:{}/swagger-ui.html", serverPort);
        log.info("Health     : http://localhost:{}/actuator/health", serverPort);
        log.info("H2 Console : http://localhost:{}/h2-console", serverPort);
        log.info("==========================================================");
    }
}
