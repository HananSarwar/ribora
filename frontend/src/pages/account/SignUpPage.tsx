import { useState } from "react";

import { TextField } from "../../components/TextField";
import { api } from "../../lib/api";
import { useNotice } from "../../lib/notice";
import { AccountForm } from "./AccountForm";

const MIN_PASSWORD = 8;

export function SignUpPage() {
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { notify } = useNotice();

  async function signUp() {
    const account = await api.signUp({ name, email, password, roll_no: rollNo.trim() || null });
    notify(`Welcome, ${account.name}! Your account is ready and you are logged in.`);
    return account;
  }

  return (
    <AccountForm
      title="Make an account"
      intro="Then your questions, results and reports are saved, and only you can see them."
      action="Make my account"
      other={{ question: "Do you have an account?", to: "/login", label: "Log in" }}
      onSubmit={signUp}
    >
      <TextField
        label="Your name"
        autoComplete="name"
        maxLength={100}
        required
        value={name}
        onChange={setName}
      />
      <TextField
        label="Roll number"
        maxLength={50}
        hint="You can leave this out. It goes on your reports."
        value={rollNo}
        onChange={setRollNo}
      />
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
        autoComplete="new-password"
        minLength={MIN_PASSWORD}
        maxLength={128}
        required
        hint={`At least ${MIN_PASSWORD} letters or numbers. Three words together work well.`}
        value={password}
        onChange={setPassword}
      />
    </AccountForm>
  );
}
