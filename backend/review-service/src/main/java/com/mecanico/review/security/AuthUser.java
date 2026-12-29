package com.mecanico.review.security;

public record AuthUser(Long id, String email, String role, String fullName) {
}
