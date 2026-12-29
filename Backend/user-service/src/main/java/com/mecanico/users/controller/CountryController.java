package com.mecanico.users.controller;

import com.mecanico.users.service.CountryService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/countries")
public class CountryController {

    private final CountryService countryService;

    public CountryController(CountryService countryService) {
        this.countryService = countryService;
    }

    /** Full Tunisia country reference (name, codes, phone prefix, currency, governorates). */
    @GetMapping("/tunisia")
    public CountryService.CountryInfo tunisia() {
        return countryService.tunisia();
    }

    /** List of the 24 Tunisian governorates with capital and ISO-3166-2 code. */
    @GetMapping("/tunisia/governorates")
    public java.util.List<CountryService.Governorate> governorates() {
        return countryService.tunisianGovernorates();
    }
}
