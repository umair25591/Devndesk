/* "Click here to write us a message" box: expands to show the textarea */
class IdeaForm {
    constructor(selector) {
        this.box = document.querySelector(selector);
        if (!this.box) return;
        this.textarea = this.box.querySelector("#my-idea");
        this.fill = this.box.querySelector(".idea-form__fill");
        this.box.addEventListener("click", (e) => this.toggle(e));
        document.addEventListener("keydown", (e) => {
            if (e.code === "Escape") this.setExpanded(false);
        });
    }

    setExpanded(value) {
        this.expanded = value;
        this.box.setAttribute("data-expanded", `${value}`);
    }

    toggle(e) {
        if (!e.target.hasAttribute("data-toggle")) return;
        if (this.fill) this.fill.style.width = "100%";
        this.setExpanded(!this.expanded);
        if (this.expanded) this.textarea?.focus();
    }
}

new IdeaForm("#idea");

const contactForm = document.querySelector("#contactForm");
const phoneInputField = document.querySelector("#phone-number");
const formStatus = document.querySelector("#formStatus");

const phoneInput = window.intlTelInput(phoneInputField, {
    initialCountry: "us",
    separateDialCode: true,
    autoPlaceholder: "aggressive",
    utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.8/js/utils.js",
});

// digits only; the dial code is shown separately by intl-tel-input
phoneInputField.addEventListener("input", function () {
    this.value = this.value.replace(/[^0-9]/g, "").slice(0, 15);
});

function setStatus(message, type) {
    formStatus.textContent = message;
    formStatus.classList.toggle("is-error", type === "error");
    formStatus.classList.toggle("is-success", type === "success");
}

function validateForm(form) {
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const phone = phoneInputField.value.trim();
    const category = form.elements.project_category.value;
    const details = form.elements.project_details.value.trim();

    if (!name) return "Please enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Please enter a valid email address.";
    if (phone.length < 6) return "Please enter a valid phone number.";
    if (!category) return "Please choose a project category.";
    if (!details) return "Please write us a short message about your project.";
    return null;
}

function playSentAnimation(button) {
    $(".plane").addClass("fly");
    $(".hidden").addClass("visible");
    $(".replace").removeClass("fa-paper-plane").addClass("fa-check");
    $("#sendSpan").text("SENT").hide();
    $(button).addClass("done");
}

contactForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const error = validateForm(this);
    if (error) {
        setStatus(error, "error");
        return;
    }

    const button = this.querySelector("#submitButton");
    const data = new FormData(this);
    const dialCode = phoneInput.getSelectedCountryData().dialCode;
    data.set("phone", phoneInput.getNumber() || `+${dialCode} ${phoneInputField.value}`);

    button.disabled = true;
    setStatus("Sending…");

    try {
        const response = await fetch(this.action, {
            method: "POST",
            body: data,
            headers: { Accept: "application/json" },
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok || !result.ok) {
            throw new Error(result.message || "Something went wrong. Please try again later.");
        }

        playSentAnimation(button);
        setStatus("Thanks! Your message has been sent. We'll get back to you soon.", "success");
        this.reset();
    } catch (err) {
        button.disabled = false;
        setStatus(err.message, "error");
    }
});
