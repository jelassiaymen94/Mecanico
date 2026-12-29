package com.mecanico.users.controller;

import com.mecanico.users.dto.UserDtos;
import com.mecanico.users.entity.UserRole;
import com.mecanico.users.entity.UserStatus;
import com.mecanico.users.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {

    private final UserService userService;

    public AdminUserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public UserDtos.PageResponse<UserDtos.UserResponse> search(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) UserRole role,
            @RequestParam(required = false) UserStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return userService.search(search, role, status, page, size);
    }

    @GetMapping("/stats")
    public UserDtos.UserStatsResponse stats() {
        return userService.stats();
    }

    @GetMapping("/{id}")
    public UserDtos.UserResponse get(@PathVariable Long id) {
        return userService.adminGet(id);
    }

    @PostMapping("/{id}/impersonate")
    public UserDtos.ImpersonationResponse impersonate(@PathVariable Long id) { return userService.impersonate(id); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserDtos.UserResponse create(@Valid @RequestBody UserDtos.AdminCreateUserRequest request) {
        return userService.adminCreate(request);
    }

    @PutMapping("/{id}")
    public UserDtos.UserResponse update(@PathVariable Long id,
                                        @Valid @RequestBody UserDtos.AdminUpdateUserRequest request) {
        return userService.adminUpdate(id, request);
    }

    @PatchMapping("/{id}/role")
    public UserDtos.UserResponse updateRole(@PathVariable Long id,
                                            @Valid @RequestBody UserDtos.RoleUpdateRequest request) {
        return userService.updateRole(id, request.role());
    }

    @PatchMapping("/{id}/status")
    public UserDtos.UserResponse updateStatus(@PathVariable Long id,
                                              @Valid @RequestBody UserDtos.StatusUpdateRequest request) {
        return userService.updateStatus(id, request.status());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        userService.deleteUser(id);
    }
}
