package com.example.crm;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LeadRepository extends JpaRepository<Lead, UUID>, JpaSpecificationExecutor<Lead> {

    Optional<Lead> findByOsmId(String osmId);

    @Query("select distinct l.city from Lead l where l.city is not null order by l.city asc")
    List<String> findDistinctCities();

    @Query("select l.status, count(l) from Lead l group by l.status")
    List<Object[]> countByStatus();

    @Query("select l.category, count(l) from Lead l group by l.category")
    List<Object[]> countByCategory();

    @Query("select l.city, count(l) from Lead l group by l.city order by count(l) desc")
    List<Object[]> countByCity();

    long countByReviewedFalse();

    @Query("select count(l) from Lead l where l.followUpDate is not null and l.followUpDate <= :today")
    long countFollowUpsDue(@Param("today") LocalDate today);
}
