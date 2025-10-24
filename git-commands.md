# Git Commands for Pushing to GitHub

Once you create a GitHub repository, use these commands:

```bash
# Add your GitHub repository as remote (replace YOUR_USERNAME and YOUR_REPO)
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git

# Push your code to GitHub
git push -u origin main

# Or if your default branch is master:
git push -u origin master
```

## Alternative: If you have SSH set up
```bash
# Add remote with SSH
git remote add origin git@github.com:YOUR_USERNAME/YOUR_REPO.git

# Push with SSH
git push -u origin main
```

## Check current status
Your code is committed locally with commit hash: f128e62

## What's included in this commit:
- Enhanced Pet Booking System with advanced slot management
- Dual booking slot system (max 2 bookings per slot)
- Pet Grooming service restriction (1:30 PM slot disabled)
- Real-time slot availability with color coding
- Database integration with SQL Server
- Performance optimizations
- Complete frontend and backend implementation