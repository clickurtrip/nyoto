# Deploy Nyoto on Namecheap shared hosting (cPanel Node.js)

Trial setup. Not for the real 500-guest send until it passes the stability test at the bottom.

## 1. Upload
1. cPanel > File Manager > open the folder `nyoto` (the Application root you created).
2. Upload `nyoto.zip` there, then right-click > Extract. Delete the zip afterwards.
   `server.js`, `package.json` and the `.next` folder must sit directly inside `nyoto`, not in a sub-folder.

## 2. Settings file
In File Manager, inside `nyoto`, create a new file named `.env.local` and paste (change the values):

    APP_URL=https://nyoto.clickurtrip.in
    AUTH_SECRET=<long random string, 40+ characters>
    DATA_DIR=/home/cliczyho/nyoto-data
    SUPERADMIN_EMAIL=<your email>
    APP_NAME=Nyoto
    SQLITE_DRIVER=builtin

`DATA_DIR` is outside the app folder, so reuploads never wipe guests or files. Create the empty folder `nyoto-data` in your home folder first.

## 3. Install the packages (SSH)
    ssh -p 21098 -o IdentitiesOnly=yes -i ~/.ssh/nimantran_key cliczyho@198.54.116.3
    source /home/cliczyho/nodevenv/nyoto/22/bin/activate   # use the exact line shown on the Node.js App page
    cd ~/nyoto
    npm install --omit=dev
    node -e "const s=require('sharp');const {DatabaseSync}=require('node:sqlite');new DatabaseSync(':memory:');s({create:{width:8,height:8,channels:3,background:'#fff'}}).png().toBuffer().then(()=>console.log('image library + database OK'))"

`SQLITE_DRIVER=builtin` makes the app use Node's built-in SQLite, because the server's glibc 2.28 cannot load the better-sqlite3 add-on.
If the last line prints `image library + database OK`, continue. Otherwise send me the error text.

## 4. Start
cPanel > Setup Node.js App > open the app > **Restart**. Then open https://nyoto.clickurtrip.in.
Sign up with SUPERADMIN_EMAIL to get the /admin area.

## 5. Pass/fail test
Create a test event with 500 sample guests, generate all cards, leave the app idle for an hour, then send a test message and check the delivery receipt arrives. If cards fail midway or the app restarts by itself, move to the VPS.


## Settings and keys (new)

After you log in as the owner, open **Platform admin, Settings and keys**. WhatsApp, OpenAI, email, sign-up and help settings are saved there, encrypted, and apply at once without a restart. Values saved there win over `.env.local`, so the old lines can stay or be removed. Only `APP_URL`, `AUTH_SECRET`, `DATA_DIR` and `SUPERADMIN_EMAIL` must stay in `.env.local`. Do not change `AUTH_SECRET` later: saved keys cannot be read after that and would need to be entered again.

When you upload a new version that adds a package (this one adds `nodemailer`), run `npm install --omit=dev` in the app folder once, then restart the app.

## Updating to the version with printable labels

This update adds two packages (pdf-lib and qrcode). After uploading the new files:

1. In cPanel, open Setup Node.js App, choose Run NPM Install (or in SSH: `source ~/nodevenv/nyoto/22/bin/activate && cd ~/nyoto && npm install --omit=dev`).
2. Restart the Node.js app.
3. The database updates itself on start (new guest columns address and table).

Labels: owner can set "Free label sheets per print" in Admin, Settings, and unlock an account from Admin, Accounts ("Labels unlocked").
