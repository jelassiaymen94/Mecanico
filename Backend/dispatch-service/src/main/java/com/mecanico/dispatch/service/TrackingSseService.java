package com.mecanico.dispatch.service;

import com.mecanico.dispatch.dto.TrackingUpdate;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class TrackingSseService {

    private final Map<Long, CopyOnWriteArrayList<SseEmitter>> emittersByRequest = new ConcurrentHashMap<>();

    public SseEmitter subscribe(Long requestId, TrackingUpdate snapshot) {
        SseEmitter emitter = new SseEmitter(0L);
        emittersByRequest.computeIfAbsent(requestId, key -> new CopyOnWriteArrayList<>()).add(emitter);

        Runnable cleanup = () -> remove(requestId, emitter);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(exception -> cleanup.run());

        try {
            emitter.send(SseEmitter.event()
                    .name("tracking")
                    .data(snapshot, MediaType.APPLICATION_JSON));
        } catch (IOException exception) {
            cleanup.run();
            emitter.completeWithError(exception);
        }

        return emitter;
    }

    public void publish(TrackingUpdate update) {
        CopyOnWriteArrayList<SseEmitter> emitters = emittersByRequest.get(update.requestId());
        if (emitters == null) {
            return;
        }

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                        .name("tracking")
                        .data(update, MediaType.APPLICATION_JSON));
            } catch (IOException | IllegalStateException exception) {
                remove(update.requestId(), emitter);
                emitter.completeWithError(exception);
            }
        }
    }

    private void remove(Long requestId, SseEmitter emitter) {
        CopyOnWriteArrayList<SseEmitter> emitters = emittersByRequest.get(requestId);
        if (emitters == null) {
            return;
        }
        emitters.remove(emitter);
        if (emitters.isEmpty()) {
            emittersByRequest.remove(requestId, emitters);
        }
    }
}
