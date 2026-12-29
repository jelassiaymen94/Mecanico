package com.mecanico.vehiclepassport.dto;
import jakarta.validation.constraints.*; import java.time.LocalDate;
public final class AssignmentDtos { private AssignmentDtos(){}
 public record CreateRequest(@NotNull Long vehicleId,@NotNull Long driverId,@NotNull LocalDate startDate,@NotNull Integer startingMileage){}
 public record EndRequest(@NotNull LocalDate endDate,@NotNull Integer endingMileage){}
 public record Response(Long id,Long vehicleId,Long driverId,Long fleetManagerId,LocalDate startDate,LocalDate endDate,Integer startingMileage,Integer endingMileage){}
}
