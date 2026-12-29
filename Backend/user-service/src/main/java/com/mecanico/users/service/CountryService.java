package com.mecanico.users.service;

import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Reference data for countries and Tunisian governorates.
 * <p>
 * Country names, codes and phone prefixes follow <a href="https://restcountries.com">RestCountries</a>.
 * Governorates (wilayat) are the 24 first-level administrative divisions of Tunisia.
 */
@Service
public class CountryService {

    private static final String TUNISIA_CODE = "TN";
    private static final String TUNISIA_NAME = "Tunisia";
    private static final String TUNISIA_PHONE_PREFIX = "+216";

    /** All 24 Tunisian governorates with their capital and ISO-3166-2 code. */
    private static final List<Governorate> GOVERNORATES = List.of(
            new Governorate("Tunis", "Tunis", "TN-11"),
            new Governorate("Ariana", "Ariana", "TN-12"),
            new Governorate("Ben Arous", "Ben Arous", "TN-13"),
            new Governorate("Manouba", "Manouba", "TN-14"),
            new Governorate("Nabeul", "Nabeul", "TN-21"),
            new Governorate("Zaghouan", "Zaghouan", "TN-22"),
            new Governorate("Bizerte", "Bizerte", "TN-31"),
            new Governorate("Béja", "Béja", "TN-32"),
            new Governorate("Jendouba", "Jendouba", "TN-33"),
            new Governorate("Le Kef", "Kef", "TN-34"),
            new Governorate("Siliana", "Siliana", "TN-35"),
            new Governorate("Sousse", "Sousse", "TN-41"),
            new Governorate("Monastir", "Monastir", "TN-42"),
            new Governorate("Mahdia", "Mahdia", "TN-43"),
            new Governorate("Sfax", "Sfax", "TN-44"),
            new Governorate("Kairouan", "Kairouan", "TN-51"),
            new Governorate("Sidi Bouzid", "Sidi Bouzid", "TN-52"),
            new Governorate("Kasserine", "Kasserine", "TN-53"),
            new Governorate("Gafsa", "Gafsa", "TN-61"),
            new Governorate("Tozeur", "Tozeur", "TN-62"),
            new Governorate("Kébili", "Kébili", "TN-71"),
            new Governorate("Gabès", "Gabès", "TN-72"),
            new Governorate("Médenine", "Médenine", "TN-73"),
            new Governorate("Tataouine", "Tataouine", "TN-81")
    );

    public CountryInfo tunisia() {
        return new CountryInfo(
                TUNISIA_NAME,
                TUNISIA_CODE,
                "TUN",
                TUNISIA_PHONE_PREFIX,
                "TND",
                "Africa",
                GOVERNORATES
        );
    }

    public List<Governorate> tunisianGovernorates() {
        return GOVERNORATES;
    }

    public record CountryInfo(
            String name,
            String code,
            String code3,
            String phonePrefix,
            String currency,
            String region,
            List<Governorate> governorates
    ) {
    }

    public record Governorate(
            String name,
            String capital,
            String isoCode
    ) {
    }
}
