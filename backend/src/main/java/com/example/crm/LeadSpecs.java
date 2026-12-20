package com.example.crm;

import jakarta.persistence.criteria.Predicate;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

public final class LeadSpecs {

    private LeadSpecs() {
    }

    public static Specification<Lead> filter(
            String search,
            String city,
            String category,
            String status,
            Boolean reviewed,
            Boolean followUpDue
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (StringUtils.hasText(search)) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(root.get("address")), pattern),
                        cb.like(cb.lower(root.get("city")), pattern)
                ));
            }
            if (StringUtils.hasText(city)) {
                predicates.add(cb.equal(root.get("city"), city.trim()));
            }
            if (StringUtils.hasText(category)) {
                predicates.add(cb.equal(root.get("category"), category.trim()));
            }
            if (StringUtils.hasText(status)) {
                predicates.add(cb.equal(root.get("status"), status.trim()));
            }
            if (reviewed != null) {
                predicates.add(cb.equal(root.get("reviewed"), reviewed));
            }
            if (Boolean.TRUE.equals(followUpDue)) {
                predicates.add(cb.isNotNull(root.get("followUpDate")));
                predicates.add(cb.lessThanOrEqualTo(root.get("followUpDate"), LocalDate.now()));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
