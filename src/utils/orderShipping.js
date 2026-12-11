export function getOrderShipping(order) {
    const legacy = order.shippingAddress;

    return {
        name: order.recipientName || legacy?.fullName || legacy?.full_name,
        phone: order.recipientPhone || legacy?.phoneNumber || legacy?.phone_number,
        address: order.fullAddress || [legacy?.street, legacy?.ward, legacy?.district, legacy?.city]
            .filter((part) => part?.trim())
            .join(", "),
    };
}
