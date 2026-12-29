package com.mecanico.provider.entity;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import com.mecanico.provider.enums.ProviderStatus;
import com.mecanico.provider.enums.ProviderType;
import com.mecanico.provider.enums.ServiceType;
import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "providers")
public class Provider {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private String userId;

    @NotBlank(message = "Le nom du prestataire est obligatoire")
    @Column(nullable = false)
    private String name;

    @NotNull(message = "Le type de prestataire est obligatoire")
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ProviderType type;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 50)
    private String phone;

    @Email
    @Column(length = 120)
    private String email;

    @Column(length = 255)
    private String address;

    private Double latitude;

    private Double longitude;

    @Column(length = 100)
    private String city;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ProviderStatus status = ProviderStatus.ACTIVE;

    @Column(nullable = false)
    private Boolean available = true;

    @Column(precision = 10, scale = 2)
    private BigDecimal price; // Prix à partir de

    @Column(name = "rating_avg")
    private Double ratingAvg = 0.0;

    @Column(name = "rating_count")
    private Integer ratingCount = 0;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @JsonManagedReference
    @OneToMany(mappedBy = "provider", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private List<ServiceOffering> services = new ArrayList<>();

    @JsonManagedReference
    @OneToMany(mappedBy = "provider", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private List<AvailabilitySlot> availabilitySlots = new ArrayList<>();

    public Provider() {
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        if (this.status == null) this.status = ProviderStatus.ACTIVE;
        if (this.available == null) this.available = true;
        if (this.ratingAvg == null) this.ratingAvg = 0.0;
        if (this.ratingCount == null) this.ratingCount = 0;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    // Business methods requested in the class diagram
    public void updateRating(double newRating) {
        if (newRating < 1.0 || newRating > 5.0) {
            throw new IllegalArgumentException("La note doit être comprise entre 1 et 5");
        }
        int currentCount = (this.ratingCount != null) ? this.ratingCount : 0;
        double currentAvg = (this.ratingAvg != null) ? this.ratingAvg : 0.0;

        double total = currentAvg * currentCount;
        this.ratingCount = currentCount + 1;
        this.ratingAvg = Math.round(((total + newRating) / this.ratingCount) * 10.0) / 10.0;
    }

    public void deactivate() {
        this.status = ProviderStatus.INACTIVE;
        this.available = false;
    }

    // Helper methods for bidirectional relationships
    public void addService(ServiceOffering service) {
        services.add(service);
        service.setProvider(this);
    }

    public void removeService(ServiceOffering service) {
        services.remove(service);
        service.setProvider(null);
    }

    public void addAvailabilitySlot(AvailabilitySlot slot) {
        availabilitySlots.add(slot);
        slot.setProvider(this);
    }

    public void removeAvailabilitySlot(AvailabilitySlot slot) {
        availabilitySlots.remove(slot);
        slot.setProvider(null);
    }

    // Getters and Setters
    @ElementCollection
    @CollectionTable(name = "provider_closures", joinColumns = @JoinColumn(name = "provider_id"))
    @Column(name = "closed_on", nullable = false)
    private java.util.Set<java.time.LocalDate> closedDates = new java.util.HashSet<>();

    public java.util.Set<java.time.LocalDate> getClosedDates() { return closedDates; }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public ProviderType getType() {
        return type;
    }

    public void setType(ProviderType type) {
        this.type = type;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public Double getLatitude() {
        return latitude;
    }

    public void setLatitude(Double latitude) {
        this.latitude = latitude;
    }

    public Double getLongitude() {
        return longitude;
    }

    public void setLongitude(Double longitude) {
        this.longitude = longitude;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public ProviderStatus getStatus() {
        return status;
    }

    public void setStatus(ProviderStatus status) {
        this.status = status;
    }

    public Boolean getAvailable() {
        return available;
    }

    public void setAvailable(Boolean available) {
        this.available = available;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public void setPrice(BigDecimal price) {
        this.price = price;
    }

    public Double getRatingAvg() {
        return ratingAvg;
    }

    public void setRatingAvg(Double ratingAvg) {
        this.ratingAvg = ratingAvg;
    }

    public Integer getRatingCount() {
        return ratingCount;
    }

    public void setRatingCount(Integer ratingCount) {
        this.ratingCount = ratingCount;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public List<ServiceType> getSupportedServiceTypes() {
        return type.supportedServices();
    }

    public List<ServiceOffering> getServices() {
        return services;
    }

    public void setServices(List<ServiceOffering> services) {
        this.services = services;
    }

    public List<AvailabilitySlot> getAvailabilitySlots() {
        return availabilitySlots;
    }

    public void setAvailabilitySlots(List<AvailabilitySlot> availabilitySlots) {
        this.availabilitySlots = availabilitySlots;
    }
}
