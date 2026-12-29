package com.mecanico.provider.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

public class RatingUpdateRequest {

    @NotNull(message = "La note est obligatoire")
    @DecimalMin(value = "1.0", message = "La note minimale est de 1.0")
    @DecimalMax(value = "5.0", message = "La note maximale est de 5.0")
    private Double rating;

    public RatingUpdateRequest() {
    }

    public RatingUpdateRequest(Double rating) {
        this.rating = rating;
    }

    public Double getRating() {
        return rating;
    }

    public void setRating(Double rating) {
        this.rating = rating;
    }
}
