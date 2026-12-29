package com.mecanico.users.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.time.LocalTime;

@Entity
@Table(name = "notification_preference")
@Getter @Setter @NoArgsConstructor
public class NotificationPreference {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @OneToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "user_id", nullable = false, unique = true) private User user;
    @Column(name = "quiet_start", nullable = false) private LocalTime quietStart = LocalTime.of(22, 0);
    @Column(name = "quiet_end", nullable = false) private LocalTime quietEnd = LocalTime.of(7, 0);
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private NotificationFrequency frequency = NotificationFrequency.IMMEDIATE;
    @Column(name = "documents_expiring", nullable = false) private boolean documentsExpiring = true;
    @Column(name = "maintenance_reminders", nullable = false) private boolean maintenanceReminders = true;
    @Column(name = "license_expiring", nullable = false) private boolean licenseExpiring = true;
    @Column(name = "security_logins", nullable = false) private boolean securityLogins = true;
}
