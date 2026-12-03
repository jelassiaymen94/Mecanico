package com.mecanico.marketplace.service;

import com.mecanico.marketplace.dto.PriceWatchRequest;
import com.mecanico.marketplace.dto.PriceWatchResponse;
import com.mecanico.marketplace.entity.Listing;
import com.mecanico.marketplace.entity.PriceWatch;
import com.mecanico.marketplace.exception.ConflictException;
import com.mecanico.marketplace.exception.ResourceNotFoundException;
import com.mecanico.marketplace.repository.ListingRepository;
import com.mecanico.marketplace.repository.PriceWatchRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional
public class PriceWatchService {

    private final PriceWatchRepository priceWatchRepository;
    private final ListingRepository listingRepository;

    public PriceWatchService(PriceWatchRepository priceWatchRepository, ListingRepository listingRepository) {
        this.priceWatchRepository = priceWatchRepository;
        this.listingRepository = listingRepository;
    }

    @Transactional(readOnly = true)
    public List<PriceWatchResponse> list(String userId) {
        List<PriceWatch> watches = priceWatchRepository.findByUserIdOrderByCreatedAtDesc(userId);
        Map<Long, Listing> listings = listingRepository
                .findAllById(watches.stream().map(PriceWatch::getListingId).toList())
                .stream()
                .collect(Collectors.toMap(Listing::getId, Function.identity()));
        return watches.stream()
                .map(watch -> PriceWatchResponse.from(watch, listings.get(watch.getListingId())))
                .toList();
    }

    public PriceWatchResponse create(String userId, PriceWatchRequest request) {
        Listing listing = listingRepository.findById(request.listingId())
                .orElseThrow(() -> new ResourceNotFoundException("Listing " + request.listingId() + " not found"));
        if (priceWatchRepository.existsByUserIdAndListingId(userId, listing.getId())) {
            throw new ConflictException("Listing " + listing.getId() + " is already watched");
        }
        PriceWatch watch = priceWatchRepository.save(new PriceWatch(userId, listing.getId(), request.targetPrice()));
        return PriceWatchResponse.from(watch, listing);
    }

    public void delete(String userId, Long watchId) {
        PriceWatch watch = priceWatchRepository.findByIdAndUserId(watchId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Price watch " + watchId + " not found"));
        priceWatchRepository.delete(watch);
    }
}
