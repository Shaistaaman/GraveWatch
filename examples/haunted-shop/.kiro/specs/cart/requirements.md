# Requirements Document

## Introduction

A tiny shopping cart for an online shop. This spec is intentionally haunted:
it is the demo project for GraveWatch.

## Requirements

### Requirement 1

**User Story:** As a shopper, I want to add products to my cart, so that I can buy them together.

#### Acceptance Criteria

1. WHEN a shopper adds a product to the cart THEN the system SHALL increase the item quantity.
2. IF the product is out of stock THEN the system SHALL reject the add request.

### Requirement 2

**User Story:** As a shopper, I want an accurate total, so that I know what I will pay.

#### Acceptance Criteria

1. WHEN the cart changes THEN the system SHALL recalculate the cart total.
2. WHERE a discount code is applied THEN the system SHALL reduce the total by the discount percentage.

### Requirement 3

**User Story:** As a shopper, I want to check out, so that my order is placed.

#### Acceptance Criteria

1. WHEN a shopper checks out THEN the system SHALL create an order from the cart.
2. WHEN an order is created THEN the system SHALL email a receipt to the shopper.
3. THE system SHALL empty the cart after checkout.
