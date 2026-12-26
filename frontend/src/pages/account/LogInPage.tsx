import { useState } from "react";

import { TextField } from "../../components/TextField";
import { api } from "../../lib/api";
import { AccountForm } from "./AccountForm";

export function LogInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  return (
    <AccountForm
      title="Log in"
      intro="Your projects are waiting for you."
      action="Log in"
      other={{ question: "New here?", to: "/signup", label: "Make an account" }}
      onSubmit={() => api.logIn({ email, password })}
    >
      <TextField
        label="Email"
        type="email"
        autoComplete="username"
        required
        value={email}
        onChange={setEmail}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        hint="Forgot it? Your teacher or whoever runs Ribora can give you a new one."
        value={password}
        onChange={setPassword}
      />
    </AccountForm>
  );
}
