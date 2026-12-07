
$(document).ready(function () {

    let submissions = JSON.parse(
        localStorage.getItem("eventSubmissions") || "[]"
    );

    // Display submitted events
    function displaySubmissions(searchText = "") {
        const table = $("#submissionTable");
        table.empty();

        const filteredSubmissions = submissions.filter(event =>
            (event.description || "").toLowerCase().includes(searchText.toLowerCase()) ||
            (event.category || "").toLowerCase().includes(searchText.toLowerCase()) ||
            String(event.id || "").toLowerCase().includes(searchText.toLowerCase())
        );

        if (filteredSubmissions.length === 0) {
            table.append(
                '<tr><td colspan="7" class="text-center">No submissions found.</td></tr>'
            );
            return;
        }

        filteredSubmissions.forEach(event => {
            table.append(`
                <tr>
                    <td>${escapeHTML(event.id)}</td>
                    <td>${escapeHTML(event.description)}</td>
                    <td>${escapeHTML(event.category)}</td>
                    <td>${escapeHTML(event.submittedBy || "N/A")}</td>
                    <td>${escapeHTML(event.info || "N/A")}</td>
                    <td>${escapeHTML(event.status || "Pending")}</td>
                    <td>
                        <button type="button"
                            class="btn btn-sm btn-primary select-event"
                            data-id="${escapeHTML(event.id)}">
                            Review
                        </button>
                    </td>
                </tr>
            `);
        });
    }

    // Safely display event information
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    // Search submissions
    $("#searchBar").on("input", function () {
        displaySubmissions($(this).val());
    });

    // Select event to review
    $("#submissionTable").on("click", ".select-event", function () {
        $("#itemId").val($(this).attr("data-id"));
        $("#status").focus();
    });

    // Submit approval decision
    $("#approvalForm").on("submit", function (event) {
        event.preventDefault();

        const eventId = $("#itemId").val().trim();
        const status = $("#status").val();
        const comments = $("#reviewComments").val().trim();

        const submission = submissions.find(
            event => String(event.id) === eventId
        );

        if (!submission) {
            showMessage("Event ID not found.", "danger");
            return;
        }

        if (!status) {
            showMessage("Please choose an approval status.", "danger");
            return;
        }

        submission.status = status;
        submission.reviewComments = comments;

        localStorage.setItem(
            "eventSubmissions",
            JSON.stringify(submissions)
        );

        displaySubmissions($("#searchBar").val());
        $("#approvalForm")[0].reset();

        showMessage("Review submitted successfully!", "success");
    });

    // Clear form
    $("#cancelButton").on("click", function () {
        $("#approvalForm")[0].reset();
        $("#message").addClass("d-none").text("");
    });

    // Display messages
    function showMessage(message, type) {
        $("#message")
            .removeClass("d-none alert-success alert-danger")
            .addClass("alert alert-" + type)
            .text(message);
    }

    // Load submissions when page opens
    displaySubmissions();

});
