package com.mecanico.review.forum.domain;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Fixed forum categories, seeded at startup. No category CRUD in the MVP.
 */
@Document(collection = "forum_categories")
public class ForumCategory {

    @Id
    private String id;

    @Indexed(unique = true)
    private String slug;

    private String name;

    private String description;

    private Integer position;

    protected ForumCategory() {
    }

    public ForumCategory(String slug, String name, String description, Integer position) {
        this.slug = slug;
        this.name = name;
        this.description = description;
        this.position = position;
    }

    public String getId() {
        return id;
    }

    public String getSlug() {
        return slug;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public Integer getPosition() {
        return position;
    }
}
