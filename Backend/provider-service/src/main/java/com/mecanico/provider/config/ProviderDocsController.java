package com.mecanico.provider.config;

import java.util.Map;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseBody;

@Controller
public class ProviderDocsController {
    @GetMapping("/swagger-ui.html")
    public String swaggerAlias() {
        return "redirect:/api/providers/docs";
    }

    @GetMapping("/api/providers/docs/config")
    @ResponseBody
    public Map<String, String> configuration() {
        return Map.of("url", "/api/providers/docs/schema");
    }

    @GetMapping("/api/providers/docs/schema")
    public String schema() {
        return "forward:/v3/api-docs";
    }
}
