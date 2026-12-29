package com.mecanico.review.security;

import com.mecanico.review.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
public class CurrentUser {

    public AuthUser require() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof AuthUser user)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return user;
    }

    public Long id() {
        return require().id();
    }

    public String role() {
        return require().role();
    }

    public boolean isAdmin() {
        return "ADMIN".equals(role());
    }

    public boolean isProvider() {
        return "PROVIDER".equals(role());
    }
}
