package com.mecanico.users.entity;
import jakarta.persistence.*;
import lombok.Getter; import lombok.NoArgsConstructor; import lombok.Setter;
import java.time.LocalDateTime;
@Entity @Table(name="two_factor_auth") @Getter @Setter @NoArgsConstructor
public class TwoFactorAuth {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @OneToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="user_id",nullable=false,unique=true) private User user;
 @Column(nullable=false,length=64) private String secret;
 @Column(nullable=false) private boolean enabled;
 @Column(name="recovery_hashes",columnDefinition="TEXT") private String recoveryHashes;
 @Column(name="created_at",nullable=false) private LocalDateTime createdAt;
 @PrePersist void create(){createdAt=LocalDateTime.now();}
}
