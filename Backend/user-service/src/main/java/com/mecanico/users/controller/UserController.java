package com.mecanico.users.controller;

import com.mecanico.users.dto.AddressDtos;
import com.mecanico.users.dto.UserDtos;
import com.mecanico.users.service.UserService;
import com.mecanico.users.service.AuditService;
import com.mecanico.users.entity.AuditLog;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/users/me")
public class UserController {

    private final UserService userService;
    private final AuditService audit;

    public UserController(UserService userService, AuditService audit) {
        this.userService = userService;
        this.audit = audit;
    }

    @GetMapping
    public UserDtos.UserResponse me() {
        return userService.me();
    }

    @GetMapping("/export")
    public java.util.Map<String,Object> export() { return userService.exportMyData(); }

    @DeleteMapping("/account")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount() { userService.deleteMyAccount(); }

    @GetMapping("/audit")
    public List<UserDtos.AuditEventResponse> audit() {
        return audit.mine(userService.currentUserId()).stream().map(this::auditResponse).toList();
    }

    private UserDtos.AuditEventResponse auditResponse(AuditLog log) {
        return new UserDtos.AuditEventResponse(log.getId(), log.getUserId(), log.getEventType(), log.getMessage(), log.getIpAddress(), log.getCreatedAt());
    }

    @PutMapping
    public UserDtos.UserResponse updateProfile(@Valid @RequestBody UserDtos.UpdateProfileRequest request) {
        return userService.updateProfile(request);
    }

    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@Valid @RequestBody UserDtos.ChangePasswordRequest request) {
        userService.changePassword(request);
    }

    @GetMapping("/license")
    public AddressDtos.DriverLicenseResponse license() { return userService.myLicense(); }

    @PutMapping("/license")
    public AddressDtos.DriverLicenseResponse saveLicense(@Valid @RequestBody AddressDtos.DriverLicenseRequest request) {
        return userService.saveLicense(request);
    }

    @DeleteMapping("/license")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteLicense() { userService.deleteLicense(); }

    @GetMapping("/sessions")
    public List<UserDtos.SessionResponse> sessions() {
        return userService.sessions();
    }

    @DeleteMapping("/sessions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeSession(@PathVariable Long id) { userService.revokeSession(id); }

    @PostMapping("/sessions/revoke-others")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeOtherSessions(@Valid @RequestBody UserDtos.SessionActionRequest request) {
        userService.revokeOtherSessions(request.currentRefreshToken());
    }

    @GetMapping("/notification-preferences")
    public UserDtos.NotificationPreferenceResponse notificationPreferences() { return userService.notificationPreferences(); }

    @PutMapping("/notification-preferences")
    public UserDtos.NotificationPreferenceResponse saveNotificationPreferences(@RequestBody UserDtos.NotificationPreferenceRequest request) {
        return userService.saveNotificationPreferences(request);
    }

    @GetMapping("/addresses")
    public List<AddressDtos.AddressResponse> addresses() {
        return userService.myAddresses();
    }

    @PostMapping("/addresses")
    @ResponseStatus(HttpStatus.CREATED)
    public AddressDtos.AddressResponse addAddress(@Valid @RequestBody AddressDtos.AddressRequest request) {
        return userService.addAddress(request);
    }

    @PutMapping("/addresses/{id}")
    public AddressDtos.AddressResponse updateAddress(@PathVariable Long id,
                                                      @Valid @RequestBody AddressDtos.AddressRequest request) {
        return userService.updateAddress(id, request);
    }

    @DeleteMapping("/addresses/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAddress(@PathVariable Long id) {
        userService.deleteAddress(id);
    }

    @PatchMapping("/addresses/{id}/default")
    public AddressDtos.AddressResponse setDefaultAddress(@PathVariable Long id) {
        return userService.setDefaultAddress(id);
    }
}
