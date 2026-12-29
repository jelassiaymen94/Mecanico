package com.mecanico.users.service;
import com.mecanico.users.entity.AuditLog;
import com.mecanico.users.repository.AuditLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service
public class AuditService {
    private final AuditLogRepository logs;
    public AuditService(AuditLogRepository logs) { this.logs = logs; }
    @Transactional public void record(Long userId, String type, String message, String ip, String agent) {
        AuditLog log = new AuditLog(); log.setUserId(userId); log.setEventType(type); log.setMessage(message); log.setIpAddress(ip); log.setUserAgent(agent); logs.save(log);
    }
    public java.util.List<AuditLog> mine(Long userId) { return logs.findByUserIdOrderByCreatedAtDesc(userId, org.springframework.data.domain.PageRequest.of(0, 50)); }
    public java.util.List<AuditLog> recent() { return logs.findAllByOrderByCreatedAtDesc(org.springframework.data.domain.PageRequest.of(0, 100)); }
}
