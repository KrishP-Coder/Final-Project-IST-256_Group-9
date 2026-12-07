
const { useState, useEffect } = React;

function Finalization() {
    const [reservation, setReservation] = useState(null);
    const [loading, setLoading] = useState(true);

    const [attendanceType, setAttendanceType] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("");

    const [message, setMessage] = useState("");
    const [isError, setIsError] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Load saved reservation
    useEffect(() => {
        async function loadReservation() {
            try {
                // First check the most recent reservation
                const savedReservation = JSON.parse(
                    localStorage.getItem("clubuReservation") || "null"
                );

                // If the latest reservation exists, use it
                if (
                    savedReservation &&
                    Array.isArray(savedReservation.items) &&
                    savedReservation.items.length > 0
                ) {
                    setReservation(savedReservation);
                    setLoading(false);
                    return;
                }

                // Otherwise check the reservations list
                const reservations = JSON.parse(
                    localStorage.getItem("clubuReservations") || "[]"
                );

                if (
                    Array.isArray(reservations) &&
                    reservations.length > 0
                ) {
                    const latest = reservations[reservations.length - 1];

                    if (latest && Array.isArray(latest.items) &&
                        latest.items.length > 0) {
                        setReservation(latest);
                        setLoading(false);
                        return;
                    }
                }

                // Finally, try loading database reservations
                let ids = JSON.parse(
                    localStorage.getItem("clubuReservationIds") || "[]"
                );

                if (!Array.isArray(ids)) {
                    ids = [ids];
                }

                ids = ids.filter(id => id !== null && id !== "");

                if (ids.length === 0) {
                    setLoading(false);
                    return;
                }

                const response = await fetch(
                    "/api/reservations/ids?ids=" + ids.join(",")
                );

                if (!response.ok) {
                    throw new Error("Could not load database reservations.");
                }

                const rows = await response.json();

                if (rows.length > 0) {
                    const loadedReservation = {
                        name: rows[0].customer_name,
                        email: rows[0].customer_email,
                        date: new Date().toISOString(),
                        total: rows.reduce(
                            (sum, item) => sum + Number(item.total), 0
                        ),
                        totalSeats: rows.reduce(
                            (sum, item) => sum + Number(item.quantity), 0
                        ),
                        reservationIds: rows.map(
                            item => item.reservation_id
                        ),
                        items: rows.map(item => ({
                            id: item.event_id,
                            reservationId: item.reservation_id,
                            description: item.description,
                            quantity: Number(item.quantity),
                            price: Number(item.total) /
                                Number(item.quantity)
                        }))
                    };

                    setReservation(loadedReservation);

                    localStorage.setItem(
                        "clubuReservation",
                        JSON.stringify(loadedReservation)
                    );
                }
            } catch (error) {
                console.error("Reservation loading error:", error);
                setMessage("Unable to load reservation information.");
                setIsError(true);
            } finally {
                setLoading(false);
            }
        }

        loadReservation();
    }, []);

    // Calculate total
    const total = reservation
        ? Number(reservation.total) || 0
        : 0;

    // Submit finalization
    async function handleSubmit(event) {
        event.preventDefault();

        if (!reservation || !reservation.items ||
            reservation.items.length === 0) {
            setMessage("No reservation found.");
            setIsError(true);
            return;
        }

        if (!attendanceType || !paymentMethod) {
            setMessage(
                "Please select an attendance type and payment method."
            );
            setIsError(true);
            return;
        }

        setSubmitting(true);
        setMessage("");
        setIsError(false);

        const finalizationData = {
            reservation: reservation,
            options: {
                attendanceType: attendanceType,
                paymentMethod: paymentMethod
            },
            total: total,
            finalizationDate: new Date().toISOString()
        };

        try {
            // Always save the finalization locally
            localStorage.setItem(
                "clubuFinalization",
                JSON.stringify(finalizationData)
            );

            // Find actual database reservation IDs
            let reservationIds = reservation.reservationIds || [];

            if (!Array.isArray(reservationIds)) {
                reservationIds = [reservationIds];
            }

            if (reservationIds.length === 0) {
                reservationIds = reservation.items
                    .map(item => item.reservationId)
                    .filter(id => id !== undefined && id !== null);
            }

            // Only submit to database if real reservation IDs exist
            if (reservationIds.length > 0) {
                for (let i = 0; i < reservationIds.length; i++) {
                    const item = reservation.items[i];

                    const response = await fetch("/api/finalizations", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            reservation_id: reservationIds[i],
                            attendance_type: attendanceType,
                            payment_method: paymentMethod,
                            total: item
                                ? Number((
                                    item.price * item.quantity
                                ).toFixed(2))
                                : total
                        })
                    });

                    if (!response.ok) {
                        throw new Error(
                            "Database finalization failed."
                        );
                    }
                }

                setMessage(
                    "Reservation successfully finalized and saved to database!"
                );
            } else {
                setMessage(
                    "Reservation successfully finalized and saved locally!"
                );
            }

            setIsError(false);

            // Save completion status
            localStorage.setItem(
                "clubuFinalizationComplete",
                "true"
            );

        } catch (error) {
            console.error("Finalization error:", error);
            setMessage(
                "Finalization was saved locally, but database submission failed."
            );
            setIsError(true);
        } finally {
            setSubmitting(false);
        }
    }

    // Loading screen
    if (loading) {
        return <p>Loading reservations...</p>;
    }

    // No reservation screen
    if (
        !reservation ||
        !Array.isArray(reservation.items) ||
        reservation.items.length === 0
    ) {
        return (
            <div className="alert alert-warning">
                No reservation found. Please reserve an event first.
                <p className="mt-2">
                    <a href="shoppingCart.html">
                        Return to Shopping Cart
                    </a>
                </p>
            </div>
        );
    }

    // Finalization page
    return (
        <div>
            <h2>Your Reservations</h2>

            <p>
                <strong>Name:</strong> {reservation.name}
            </p>

            <p>
                <strong>Email:</strong> {reservation.email}
            </p>

            <div className="table-responsive">
                <table className="table table-dark table-striped table-bordered">
                    <thead>
                        <tr>
                            <th>Event Name</th>
                            <th>Seats</th>
                            <th>Price</th>
                            <th>Subtotal</th>
                        </tr>
                    </thead>

                    <tbody>
                        {reservation.items.map((item, index) => (
                            <tr key={item.id || index}>
                                <td>{item.description}</td>
                                <td>{item.quantity}</td>
                                <td>
                                    ${Number(item.price).toFixed(2)}
                                </td>
                                <td>
                                    ${(
                                        Number(item.price) *
                                        Number(item.quantity)
                                    ).toFixed(2)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <h3>Total: ${total.toFixed(2)}</h3>

            <hr />

            <h2>Finalization Options</h2>

            <form onSubmit={handleSubmit}>
                <div className="mb-3">
                    <label htmlFor="attendanceType">
                        Attendance Type:
                    </label>

                    <select
                        id="attendanceType"
                        className="form-select"
                        value={attendanceType}
                        onChange={event =>
                            setAttendanceType(event.target.value)
                        }
                        required
                    >
                        <option value="">
                            Choose attendance type
                        </option>
                        <option value="Virtual">Virtual</option>
                        <option value="In Person">In Person</option>
                    </select>
                </div>

                <div className="mb-3">
                    <label htmlFor="paymentType">
                        Payment Type:
                    </label>

                    <select
                        id="paymentType"
                        className="form-select"
                        value={paymentMethod}
                        onChange={event =>
                            setPaymentMethod(event.target.value)
                        }
                        required
                    >
                        <option value="">
                            Choose payment type
                        </option>
                        <option value="Cash">Cash</option>
                        <option value="Card">Card</option>
                    </select>
                </div>

                <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                >
                    {submitting
                        ? "Submitting..."
                        : "Confirm Reservation"}
                </button>
            </form>

            {message && (
                <div
                    className={
                        isError
                            ? "alert alert-danger mt-3"
                            : "alert alert-success mt-3"
                    }
                    role="alert"
                >
                    {message}
                </div>
            )}
        </div>
    );
}

// Render React application
const rootElement = document.getElementById("finalizationRoot");

if (rootElement) {
    const root = ReactDOM.createRoot(rootElement);
    root.render(<Finalization />);
} else {
    console.error("Could not find finalizationRoot element.");
}
