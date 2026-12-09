# Automatic deploy from GitHub

Once this is set up, you do not need to upload zips or run commands any more.

**How it works:** when a change is merged into `main` on GitHub, GitHub builds the app and sends it to the Namecheap server. On the server it:

1. Makes a copy of the database (kept in `~/nyoto-deploy/db-backups`, last 30 copies).
2. Saves the version that is live now (kept in `~/nyoto-deploy/snapshots`, last 3 versions).
3. Runs `npm install` only if the package list changed.
4. Puts the new version in place and restarts the app.
5. Opens `https://nyoto.clickurtrip.in/login` to check the site works. If it does not answer within 2 minutes, it puts the previous version back by itself.

It never touches `.env.local`, `node_modules`, the `data` folder, or `nyoto-data` (guests, photos and cards).

Each change is checked first: every pull request is built by GitHub ("Check"). If the build fails, it cannot be merged.

---

## One-time setup (about 15 minutes)

### Step 1. Make a key that lets GitHub log in to the server

1. Log in to cPanel. Open **SSH Access**, then **Manage SSH Keys**.
2. Click **Generate a New Key**.
   - Key name: `github_deploy`
   - Password: cPanel requires one. Use a new password you don't use anywhere else, and keep it for Step 2. Click **Generate Key**, then **Go Back**.
3. Under **Public Keys**, find `github_deploy` and click **Manage**, then **Authorize**. Go back.
4. Under **Private Keys**, find `github_deploy` and click **View/Download**. Copy the whole text, from `-----BEGIN` to the last `-----` line. Keep this page open for Step 2.

Do not paste this key anywhere except GitHub (Step 2). Never send it in chat or email.

### Step 2. Give GitHub the server details

On GitHub, open the `nyoto` repository, then **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Add these one at a time:

| Name | Value |
|---|---|
| `SSH_PRIVATE_KEY` | the whole private key text from Step 1 |
| `SSH_HOST` | your server address, the same one you use for SSH (for example `198.54.116.3`) |
| `SSH_USER` | your cPanel username (for example `cliczyho`) |
| `SSH_KEY_PASSWORD` | the password you gave the key in Step 1 |
| `SSH_PORT` | `21098` (you can skip this one, 21098 is used if it is missing) |

### Step 3. Turn on auto-merge

1. **Settings** → **General**. Scroll to **Pull Requests**.
2. Tick **Allow auto-merge**. Also tick **Automatically delete head branches** (keeps things tidy).

### Step 4. Only merge changes that build

1. **Settings** → **Rules** → **Rulesets** → **New ruleset** → **New branch ruleset**.
2. Ruleset name: `protect main`. Enforcement status: **Active**.
3. Bypass list: click **Add bypass**, choose **Repository admin** (so you can still fix things by hand in an emergency).
4. Target branches: **Add target** → **Include default branch**.
5. Tick **Require a pull request before merging**. Set "Required approvals" to **0** (otherwise nothing merges on its own).
6. Tick **Require status checks to pass**. Click **Add checks**, type `build`, and pick it.
7. Leave **Block force pushes** ticked. Click **Create**.

### Step 5. Try it

Open **Actions** → **Deploy** → **Run workflow** → **Run workflow**. Wait for the green tick (about 5 minutes), then open the site. The first run also saves your current live version, so you can always go back to it.

---

## Everyday use

- **Merging a change** puts it live within about 5 minutes. You can watch it under **Actions**.
- **Auto-merge:** when Claude opens a pull request and turns on auto-merge, it merges by itself as soon as the build check is green, and then deploys.
- **A red cross on Deploy** means the new version was not put live, or was taken back. The site keeps running the previous version. Open the run to read the message.

## Going back to the previous version

**Actions** → **Roll back** → **Run workflow** → **Run workflow**. This puts back the version that was live before the last deploy, and takes about 2 minutes.

To see which versions are saved, run the same workflow with "What to do" set to **only list saved versions**.

The database is not rolled back (that would lose RSVPs and opens since then). A copy from before each deploy is in `~/nyoto-deploy/db-backups` if it is ever needed.

## Pausing automatic deploys (for the big send on 17 Dec)

**Settings** → **Secrets and variables** → **Actions** → **Variables** tab → **New repository variable**:
Name `DEPLOY_PAUSED`, value `true`.

Merges will then not go live by themselves. For an urgent fix while paused, start it by hand: **Actions** → **Deploy** → **Run workflow**. Delete the variable (or set it to `false`) to turn automatic deploys back on.

## If something goes wrong

- Server log of every deploy: `~/nyoto-deploy/deploy.log` (cPanel File Manager can open it).
- The app can always be restarted from cPanel → **Setup Node.js App** → **Restart**.
- The old manual method in `DEPLOY-CPANEL.md` still works.
