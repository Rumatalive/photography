let signup = false;

const title = document.getElementById("title");
const desc = document.getElementById("desc");
const name = document.getElementById("name");
const role = document.getElementById("role");
const toggleLink = document.getElementById("toggleLink");
const toggleText = document.getElementById("toggleText");
const submitBtn = document.getElementById("submitBtn");

toggleLink.onclick = () => {
  signup = !signup;

  if (signup) {
    title.textContent = "Create Account";
    desc.textContent = "Join our creative community";
    name.hidden = false;
    role.hidden = false;
    submitBtn.textContent = "Register";
    toggleText.textContent = "Already have an account?";
    toggleLink.textContent = "Sign In";
  } else {
    title.textContent = "Welcome Back";
    desc.textContent = "Sign in to continue";
    name.hidden = true;
    role.hidden = true;
    submitBtn.textContent = "Sign In";
    toggleText.textContent = "Don’t have an account?";
    toggleLink.textContent = "Sign Up";
  }
};

import { onAuthStateChanged } from 
"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// After successful login or signup
window.location.href = "/index.html";
