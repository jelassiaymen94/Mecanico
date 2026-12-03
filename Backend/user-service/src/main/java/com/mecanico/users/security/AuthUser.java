package com.mecanico.users.security;

public record AuthUser(Long id, String email, String role, String fullName) {
}
