package com.mecanico.review.forum.repository;

import com.mecanico.review.forum.domain.ForumCategory;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface ForumCategoryRepository extends MongoRepository<ForumCategory, String> {

    List<ForumCategory> findAllByOrderByPositionAsc();

    Optional<ForumCategory> findBySlug(String slug);
}
