package com.mecanico.vehiclepassport.repository;
import com.mecanico.vehiclepassport.entity.VehicleAssignment; import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
public interface VehicleAssignmentRepository extends JpaRepository<VehicleAssignment,Long>{boolean existsByVehicleIdAndDriverIdAndEndDateIsNull(Long vehicleId,Long driverId);List<VehicleAssignment> findByVehicleIdOrderByStartDateDesc(Long vehicleId);List<VehicleAssignment> findByDriverIdAndEndDateIsNull(Long driverId);Optional<VehicleAssignment> findByIdAndFleetManagerId(Long id,Long managerId);}
