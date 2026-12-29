package com.mecanico.provider.dto;

import com.mecanico.provider.enums.ProviderStatus;
import com.mecanico.provider.enums.ProviderType;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;

public class ProviderRequest {

    private String userId;

    @NotBlank(message = "Le nom du prestataire est obligatoire")
    private String name;

    @NotNull(message = "Le type de prestataire est obligatoire")
    private ProviderType type;

    private String description;
    private String phone;

    @Email(message = "Email invalide")
    private String email;

    private String address;
    private Double latitude;
    private Double longitude;
    private String city;
    private ProviderStatus status;
    private Boolean available;
    private BigDecimal price;

    @jakarta.validation.Valid
    private List<ServiceOfferingRequest> services;
    @jakarta.validation.Valid
    private List<AvailabilitySlotRequest> availabilitySlots;

    public ProviderRequest() {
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

    public List<ServiceOfferingRequest> getServices() {
        return services;
    }

    public void setServices(List<ServiceOfferingRequest> services) {
        this.services = services;
    }

    public List<AvailabilitySlotRequest> getAvailabilitySlots() {
        return availabilitySlots;
    }

    public void setAvailabilitySlots(List<AvailabilitySlotRequest> availabilitySlots) {
        this.availabilitySlots = availabilitySlots;
    }
}
