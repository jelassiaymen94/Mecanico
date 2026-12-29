package com.autoplatform.requestservice.repository;

import com.autoplatform.requestservice.entity.MaintenanceWindow;
import com.autoplatform.requestservice.entity.MaintenanceWindowStatus;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaintenanceWindowRepository extends JpaRepository<MaintenanceWindow, Long> {

    List<MaintenanceWindow> findAllByOrderByStartsAtAsc();

    List<MaintenanceWindow> findByCustomerIdOrderByStartsAtAsc(String customerId);

    List<MaintenanceWindow> findByStatusOrderByStartsAtAsc(MaintenanceWindowStatus status);
}
