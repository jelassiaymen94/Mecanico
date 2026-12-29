package com.mecanico.provider.enums;

import java.util.List;

public enum ProviderType {
    MECHANIC(ServiceType.OIL_CHANGE, ServiceType.TIRE_REPAIR, ServiceType.BATTERY_JUMP),
    TOWING(ServiceType.TOWING_LOCAL, ServiceType.TOWING_LONG, ServiceType.BATTERY_JUMP),
    FUEL(ServiceType.FUEL_DELIVERY, ServiceType.BATTERY_JUMP),
    EV_CHARGING(ServiceType.EV_CHARGE_FAST, ServiceType.EV_CHARGE_SLOW),
    PARKING();

    private final List<ServiceType> supportedServices;

    ProviderType(ServiceType... supportedServices) {
        this.supportedServices = List.of(supportedServices);
    }

    public List<ServiceType> supportedServices() {
        return supportedServices;
    }

    public boolean supports(ServiceType service) {
        return service != null && supportedServices.contains(service);
    }

    public void requireSupported(ServiceType service) {
        if (!supports(service)) {
            throw new IllegalArgumentException("Cette prestation est incompatible avec la catégorie du prestataire.");
        }
    }
}
