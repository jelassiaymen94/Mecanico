package com.mecanico.users.entity;
import jakarta.persistence.*; import lombok.Getter; import lombok.NoArgsConstructor; import lombok.Setter; import java.time.LocalDateTime;
@Entity @Table(name="verification_token",indexes=@Index(name="idx_verification_hash",columnList="token_hash")) @Getter @Setter @NoArgsConstructor
public class VerificationToken { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id; @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="user_id",nullable=false) private User user; @Column(name="token_hash",nullable=false,length=255) private String tokenHash; @Column(nullable=false,length=20) private String type; @Column(nullable=false) private LocalDateTime expiresAt; @Column(nullable=false) private boolean used; }
