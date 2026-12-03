package com.mecanico.users.controller;

import com.mecanico.users.dto.AddressDtos;
import com.mecanico.users.dto.UserDtos;
import com.mecanico.users.service.UserService;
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

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public UserDtos.UserResponse me() {
        return userService.me();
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
