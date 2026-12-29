package com.mecanico.provider.security;

import com.mecanico.provider.entity.Provider;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
public class ProviderAccess {
    public boolean isAdmin() {
        return hasRole("ADMIN");
    }

    public String ownerForNewProvider(String requestedOwner) {
        if (isAdmin()) return requestedOwner;
        if (hasRole("PROVIDER")) return currentUser().getName();
        throw denied();
    }

    public void requireManager(Provider provider) {
        if (isAdmin()) return;
        if (!hasRole("PROVIDER") || !currentUser().getName().equals(provider.getUserId())) throw denied();
    }

    public void requireAdmin() {
        if (!isAdmin()) throw denied();
    }

    private boolean hasRole(String role) {
        var authentication = currentUser();
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equals("ROLE_" + role));
    }

    private Authentication currentUser() {
        return SecurityContextHolder.getContext().getAuthentication();
    }

    private AccessDeniedException denied() {
        return new AccessDeniedException("Votre compte ne peut pas gérer ce prestataire.");
    }
}
